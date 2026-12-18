package sshclient

import (
	"context"
	"errors"
	"io"
	"net"
	"testing"
	"time"

	"golang.org/x/crypto/ssh"
)

type closeOrderConn struct {
	ssh.Conn
	closed chan struct{}
}

func (c closeOrderConn) Close() error {
	close(c.closed)
	return nil
}

type blockedCloseChannel struct {
	ssh.Channel
	closed <-chan struct{}
	err    error
}

func (c blockedCloseChannel) Close() error {
	<-c.closed
	return c.err
}

func TestCloseUnblocksChannelCloseWhenTransportIsFull(t *testing.T) {
	closed := make(chan struct{})
	session := &Session{
		conn:          closeOrderConn{closed: closed},
		channel:       blockedCloseChannel{closed: closed},
		keepaliveStop: make(chan struct{}),
	}
	done := make(chan error, 1)
	go func() { done <- session.Close() }()

	select {
	case err := <-done:
		if err != nil {
			t.Fatalf("close session: %v", err)
		}
	case <-time.After(100 * time.Millisecond):
		t.Fatal("session close blocked before transport close")
	}
}

func TestCloseAfterTransportShutdown(t *testing.T) {
	for _, channelErr := range []error{net.ErrClosed, errors.New("channel failure")} {
		closed := make(chan struct{})
		session := &Session{
			conn:          closeOrderConn{closed: closed},
			channel:       blockedCloseChannel{closed: closed, err: channelErr},
			keepaliveStop: make(chan struct{}),
		}
		want := channelErr
		if channelErr == net.ErrClosed {
			want = nil
		}
		if err := session.Close(); !errors.Is(err, want) {
			t.Errorf("channel close returned %v: session close = %v, want %v", channelErr, err, want)
		}
	}
}

func TestConnectAuthAndEcho(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()

	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	var gotFingerprint HostKeyFingerprint
	verify := func(hostPort string, fp HostKeyFingerprint) error {
		gotFingerprint = fp
		return nil // accept on first use
	}

	session, err := Connect(t.Context(), conn, server.Addr, "tester", "s3cret", verify)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	defer session.Close()

	if gotFingerprint == "" {
		t.Fatal("expected a host key fingerprint to be reported")
	}

	if err := session.RequestPTY(t.Context(), 80, 24); err != nil {
		t.Fatalf("request pty: %v", err)
	}

	if _, err := session.Write([]byte("hello\n")); err != nil {
		t.Fatalf("write: %v", err)
	}

	buf := make([]byte, len("hello\n"))
	if _, err := io.ReadFull(session, buf); err != nil {
		t.Fatalf("read: %v", err)
	}
	if string(buf) != "hello\n" {
		t.Fatalf("got %q, want %q", buf, "hello\n")
	}
}

func TestTerminalSizeValidation(t *testing.T) {
	tests := []struct {
		name       string
		cols, rows int
		wantError  bool
	}{
		{name: "minimum", cols: 1, rows: 1},
		{name: "maximum", cols: maxTerminalDimension, rows: maxTerminalDimension},
		{name: "zero columns", cols: 0, rows: 24, wantError: true},
		{name: "negative rows", cols: 80, rows: -1, wantError: true},
		{name: "columns too large", cols: maxTerminalDimension + 1, rows: 24, wantError: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateTerminalSize(tt.cols, tt.rows)
			if (err != nil) != tt.wantError {
				t.Fatalf("validateTerminalSize(%d, %d) error = %v", tt.cols, tt.rows, err)
			}
		})
	}
}

func TestConnectRejectsBadPassword(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()

	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	_, err = Connect(t.Context(), conn, server.Addr, "tester", "wrong", func(string, HostKeyFingerprint) error { return nil })
	if err == nil {
		t.Fatal("expected auth failure, got nil error")
	}
}

func TestConnectRejectsHostKey(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()

	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	sentinel := errors.New("host key rejected by test")
	verify := func(hostPort string, fp HostKeyFingerprint) error {
		return sentinel
	}

	session, err := Connect(t.Context(), conn, server.Addr, "tester", "s3cret", verify)
	if err == nil {
		t.Fatal("expected error from rejected host key, got nil")
	}
	if session != nil {
		t.Fatalf("expected nil session on host key rejection, got %+v", session)
	}
	if !errors.Is(err, sentinel) {
		t.Fatalf("expected error to wrap sentinel host key error, got %v", err)
	}
}

func TestConnectCanceledContext(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()

	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	ctx, cancel := context.WithCancel(t.Context())
	cancel()

	session, err := Connect(ctx, conn, server.Addr, "tester", "s3cret", func(string, HostKeyFingerprint) error { return nil })
	if err == nil {
		t.Fatal("expected error from canceled context, got nil")
	}
	if session != nil {
		t.Fatalf("expected nil session on canceled context, got %+v", session)
	}
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
}

func TestConnectRequiresHostKeyVerifier(t *testing.T) {
	client, server := net.Pipe()
	defer client.Close()
	defer server.Close()

	if _, err := Connect(t.Context(), client, "host:22", "tester", "secret", nil); err == nil {
		t.Fatal("Connect accepted a nil host-key verifier")
	}
}

// A relay that accepts the socket but never speaks SSH must not hang Connect
// forever. Before the connect deadline existed, this blocked indefinitely and
// left the UI stuck on "Connecting" with no recovery short of a page reload.
func TestConnectTimesOutOnSilentPeer(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	defer listener.Close()

	accepted := make(chan net.Conn, 1)
	go func() {
		silent, acceptErr := listener.Accept()
		if acceptErr != nil {
			return
		}
		accepted <- silent // hold the connection open and send nothing
	}()

	conn, err := net.DialTimeout("tcp", listener.Addr().String(), 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}

	ctx, cancel := context.WithTimeout(t.Context(), 250*time.Millisecond)
	defer cancel()

	done := make(chan error, 1)
	go func() {
		_, connectErr := Connect(ctx, conn, listener.Addr().String(), "tester", "s3cret",
			func(string, HostKeyFingerprint) error { return nil })
		done <- connectErr
	}()

	select {
	case err := <-done:
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("expected context.DeadlineExceeded, got %v", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Connect did not return after the context deadline elapsed")
	}

	select {
	case silent := <-accepted:
		silent.Close()
	default:
	}
}

func TestRequestPTYGivesUpWhenTheServerNeverReplies(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()
	server.WithholdRequestReplies.Store(true)

	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	accept := func(string, HostKeyFingerprint) error { return nil }
	session, err := Connect(t.Context(), conn, server.Addr, "tester", "s3cret", accept)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	defer session.Close()

	ctx, cancel := context.WithTimeout(t.Context(), 200*time.Millisecond)
	defer cancel()
	done := make(chan error, 1)
	go func() { done <- session.RequestPTY(ctx, 80, 24) }()

	select {
	case err := <-done:
		if !errors.Is(err, context.DeadlineExceeded) {
			t.Fatalf("RequestPTY = %v, want context.DeadlineExceeded", err)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("RequestPTY waited past its deadline for a reply that never came")
	}
}

// connectWithShell opens a PTY shell on a fresh connection to server and
// returns the session with the TCP connection beneath it.
func connectWithShell(t *testing.T, server *TestServer) (*Session, net.Conn) {
	t.Helper()
	conn, err := net.DialTimeout("tcp", server.Addr, 2*time.Second)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	accept := func(string, HostKeyFingerprint) error { return nil }
	session, err := Connect(t.Context(), conn, server.Addr, "tester", "s3cret", accept)
	if err != nil {
		t.Fatalf("connect: %v", err)
	}
	if err := session.RequestPTY(t.Context(), 80, 24); err != nil {
		t.Fatalf("request pty: %v", err)
	}
	return session, conn
}

func TestExitReportedAfterTheShellExits(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()
	server.ExitAfterShell.Store(true)

	session, _ := connectWithShell(t, server)
	if _, err := session.Read(make([]byte, 1)); !errors.Is(err, io.EOF) {
		t.Fatalf("read after exit: got %v, want EOF", err)
	}
	_ = session.Close()
	if !session.ExitReported() {
		t.Fatal("a shell that sent exit-status must count as a clean exit")
	}
}

func TestExitNotReportedWhenTheConnectionDrops(t *testing.T) {
	server, err := NewTestServer("tester", "s3cret")
	if err != nil {
		t.Fatalf("start test server: %v", err)
	}
	defer server.Close()

	session, conn := connectWithShell(t, server)
	_ = conn.Close()
	if _, err := session.Read(make([]byte, 1)); err == nil {
		t.Fatal("read after drop: want an error")
	}
	_ = session.Close()
	if session.ExitReported() {
		t.Fatal("a dropped connection must not count as a clean exit")
	}
}
