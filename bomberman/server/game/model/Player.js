export class Player {
    constructor(id, socket,roomId){
        this.id = id;
        this.socket = socket;
        this.RoomId=roomId;
        
        this.connectionStatus = "connected";
        this.reconnectTimer;
    }

    setConnectionStatus(status){
        this.connectionStatus=status;
    }

    getConnectionStatus(){
        return this.connectionStatus;
    }

    setReconnectTimer(timer){
        this.reconnectTimer=timer;
    }
    getReconnectTimer(){
        return this.reconnectTimer;
    }

    // how do we update timer ?
} 