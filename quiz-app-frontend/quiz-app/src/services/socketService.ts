// import * as signalR from '@microsoft/signalr'

// const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:5000/hubs/quiz'

// type EventHandler = (...args: unknown[]) => void

// class SocketService {
//   private connection: signalR.HubConnection | null = null
//   private handlers: Map<string, EventHandler[]> = new Map()

//   build(): signalR.HubConnection {
//     const token = localStorage.getItem('access_token')

//     this.connection = new signalR.HubConnectionBuilder()
//       .withUrl(SOCKET_URL, {
//         accessTokenFactory: () => token ?? '',
//         skipNegotiation: true,
//         transport: signalR.HttpTransportType.WebSockets,
//       })
//       .withAutomaticReconnect([0, 2000, 5000, 10000])
//       .configureLogging(signalR.LogLevel.Warning)
//       .build()

//     this.connection.onreconnecting(() => {
//       console.info('[SignalR] Reconnecting...')
//     })

//     this.connection.onreconnected(() => {
//       console.info('[SignalR] Reconnected.')
//     })

//     this.connection.onclose(() => {
//       console.info('[SignalR] Connection closed.')
//     })

//     return this.connection
//   }

//   async connect(): Promise<void> {
//     if (!this.connection) this.build()
//     if (this.connection!.state === signalR.HubConnectionState.Disconnected) {
//       await this.connection!.start()
//     }
//   }

//   async disconnect(): Promise<void> {
//     if (this.connection && this.connection.state !== signalR.HubConnectionState.Disconnected) {
//       await this.connection.stop()
//     }
//     this.handlers.clear()
//   }

//   on(event: string, handler: EventHandler): void {
//     if (!this.connection) return
//     this.connection.on(event, handler)
//     if (!this.handlers.has(event)) this.handlers.set(event, [])
//     this.handlers.get(event)!.push(handler)
//   }

//   off(event: string, handler?: EventHandler): void {
//     if (!this.connection) return
//     if (handler) {
//       this.connection.off(event, handler)
//     } else {
//       this.connection.off(event)
//       this.handlers.delete(event)
//     }
//   }

//   async invoke<T = void>(method: string, ...args: unknown[]): Promise<T> {
//     if (!this.connection) throw new Error('SignalR connection not initialized')
//     return this.connection.invoke<T>(method, ...args)
//   }

//   get state(): signalR.HubConnectionState | null {
//     return this.connection?.state ?? null
//   }
// }

// export const socketService = new SocketService()
// export default socketService
