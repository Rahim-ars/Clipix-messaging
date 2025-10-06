const WebSocket = require('ws');
const http = require('http');

// Create HTTP server
const server = http.createServer();
const wss = new WebSocket.Server({ server });

// Store connected users
const connectedUsers = new Map();

wss.on('connection', (ws, request) => {
    console.log('🔥 New client connected');
    let currentUserId = null;

    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            console.log('📨 Received:', message);
            
            switch (message.type) {
                case 'auth':
                    // Store user connection
                    currentUserId = message.userId;
                    connectedUsers.set(message.userId, ws);
                    console.log(`✅ User authenticated: ${message.userId}`);
                    
                    // Send confirmation
                    ws.send(JSON.stringify({
                        type: 'auth_success',
                        userId: message.userId
                    }));
                    break;
                    
                case 'chat_message':
                    // Send message to recipient
                    const recipientWs = connectedUsers.get(message.recipientId);
                    if (recipientWs && recipientWs.readyState === WebSocket.OPEN) {
                        recipientWs.send(JSON.stringify({
                            type: 'chat_message',
                            messageId: message.messageId,
                            senderId: message.senderId,
                            recipientId: message.recipientId,
                            text: message.text,
                            timestamp: message.timestamp,
                            chatId: message.chatId
                        }));
                        console.log(`📤 Message delivered to: ${message.recipientId}`);
                        
                        // Send delivery confirmation to sender
                        ws.send(JSON.stringify({
                            type: 'message_delivered',
                            messageId: message.messageId
                        }));
                    } else {
                        console.log(`❌ Recipient offline: ${message.recipientId}`);
                        ws.send(JSON.stringify({
                            type: 'message_failed',
                            messageId: message.messageId,
                            reason: 'recipient_offline'
                        }));
                    }
                    break;
                    
                case 'ping':
                    // Keep connection alive
                    ws.send(JSON.stringify({ type: 'pong' }));
                    break;
            }
        } catch (error) {
            console.error('❌ Error processing message:', error);
        }
    });
    
    ws.on('close', () => {
        // Remove user from connected users
        if (currentUserId) {
            connectedUsers.delete(currentUserId);
            console.log(`🔴 User disconnected: ${currentUserId}`);
        }
    });
    
    ws.on('error', (error) => {
        console.error('💥 WebSocket error:', error);
    });
    
    // Send welcome message
    ws.send(JSON.stringify({
        type: 'welcome',
        message: 'Connected to Pixi WebSocket server'
    }));
});

// Health check endpoint
server.on('request', (req, res) => {
    if (req.url === '/health') {
        res.writeHead(200);
        res.end(JSON.stringify({
            status: 'ok',
            connectedUsers: connectedUsers.size,
            timestamp: new Date().toISOString()
        }));
    }
});

// Start server
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => {
    console.log(`🚀 WebSocket server running on port ${PORT}`);
    console.log(`📡 Health check: http://localhost:${PORT}/health`);
});