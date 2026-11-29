
let globalSocketIO = null;

export const setGlobalSocketIO = (io) => {
    globalSocketIO = io;
};

export const getGlobalSocketIO = () => {
    return globalSocketIO;
};

export const emitToUser = (userId, event, data) => {
    if (!globalSocketIO) {
        console.error('❌ Global Socket.IO instance not set');
        return false;
    }

    try {
        console.log(`🔍 Attempting to emit ${event} to user ${userId}`);
        console.log(`🔍 Global Socket.IO instance:`, globalSocketIO ? 'Available' : 'Not available');

        import('../utils/socket.js').then(({ emitToUser: emitToUserUtil }) => {
            console.log(`🔍 Socket utilities imported successfully`);
            emitToUserUtil(globalSocketIO, 'user', userId, event, data);
            console.log(`📍 Event ${event} emitted to user ${userId}`);
        }).catch(error => {
            console.error('❌ Failed to emit event:', error);
        });
        return true;
    } catch (error) {
        console.error('❌ Error emitting event:', error);
        return false;
    }
};

export const emitToAllUsers = (event, data) => {
    if (!globalSocketIO) {
        console.error('❌ Global Socket.IO instance not set');
        return false;
    }

    try {
        console.log(`🔍 Broadcasting ${event} to all connected users`);
        globalSocketIO.emit(event, data);
        console.log(`📍 Event ${event} broadcasted to all users`);
        return true;
    } catch (error) {
        console.error('❌ Error broadcasting event:', error);
        return false;
    }
};

export const debugConnectedUsers = () => {
    if (!globalSocketIO) {
        console.error('❌ Global Socket.IO instance not set');
        return;
    }

    try {
        import('../utils/socket.js').then((socketModule) => {
            console.log('🔍 Debug: Checking connected users...');
            console.log('🔍 Global Socket.IO instance available');
        }).catch(error => {
            console.error('❌ Failed to import socket utilities for debugging:', error);
        });
    } catch (error) {
        console.error('❌ Error in debugConnectedUsers:', error);
    }
}; 
