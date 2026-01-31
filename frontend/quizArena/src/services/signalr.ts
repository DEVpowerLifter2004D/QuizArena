// src/services/signalr.ts
import * as signalR from '@microsoft/signalr';

let connection: signalR.HubConnection | null = null;
// src/services/signalr.ts
export const createHubConnection = (token: string): signalR.HubConnection => {
  if (connection && connection.state === signalR.HubConnectionState.Connected) {
    return connection;
  }

  connection = new signalR.HubConnectionBuilder()
    .withUrl('https://localhost:7219/gamehub', {  // ✅ ĐÚNG PORT
      accessTokenFactory: () => token,
      // Bỏ skipNegotiation để thử negotiate protocol
    })
    .withAutomaticReconnect([0, 2000, 10000])
    .configureLogging(signalR.LogLevel.Information)
      .configureLogging(signalR.LogLevel.Debug)  // ← DEBUG để xem log chi tiết

    .build();

  return connection;
};

export const startConnection = async (token: string): Promise<signalR.HubConnection> => {
  const conn = createHubConnection(token);
  
  if (conn.state === signalR.HubConnectionState.Disconnected) {
    try {
      await conn.start();
      console.log('✅ SignalR Connected');
    } catch (error) {
      console.error('❌ SignalR Connection Error:', error);
      throw error;
    }
  }
  
  return conn;
};

export const stopConnection = async () => {
  if (connection && connection.state === signalR.HubConnectionState.Connected) {
    await connection.stop();
    console.log('SignalR Disconnected');
  }
};

export default connection;