let socket = null;

export function connectSocket() {
  if (socket && socket.readyState !== WebSocket.CLOSED) {
    return socket;
  }

  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(`${protocol}//${location.host}`);

  return socket;
}