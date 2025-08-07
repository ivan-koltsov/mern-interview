const express = require('express');
const { body } = require('express-validator');
const chatController = require('../controllers/chatController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Validation rules
const createMessageValidation = [
  body('content')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message content must be between 1 and 1000 characters'),
  body('type')
    .optional()
    .isIn(['text', 'image', 'file', 'audio', 'video'])
    .withMessage('Invalid message type'),
];

const createRoomValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Room name must be between 3 and 50 characters'),
  body('type')
    .isIn(['private', 'group'])
    .withMessage('Room type must be private or group'),
  body('participants')
    .optional()
    .isArray()
    .withMessage('Participants must be an array'),
];

// All routes require authentication
router.use(protect);

// Chat rooms
router.get('/rooms', chatController.getRooms);
router.post('/rooms', createRoomValidation, validate, chatController.createRoom);
router.get('/rooms/:id', chatController.getRoom);
router.put('/rooms/:id', chatController.updateRoom);
router.delete('/rooms/:id', chatController.deleteRoom);

// Room participants
router.post('/rooms/:id/participants', chatController.addParticipant);
router.delete('/rooms/:id/participants/:userId', chatController.removeParticipant);
router.get('/rooms/:id/participants', chatController.getRoomParticipants);

// Messages
router.get('/rooms/:id/messages', chatController.getMessages);
router.post('/rooms/:id/messages', createMessageValidation, validate, chatController.createMessage);
router.put('/messages/:id', createMessageValidation, validate, chatController.updateMessage);
router.delete('/messages/:id', chatController.deleteMessage);

// Message reactions
router.post('/messages/:id/reactions', chatController.addReaction);
router.delete('/messages/:id/reactions/:reactionType', chatController.removeReaction);

// File uploads
router.post('/rooms/:id/upload', chatController.uploadFile);

// Search
router.get('/search/messages', chatController.searchMessages);
router.get('/search/rooms', chatController.searchRooms);

// User status
router.put('/status', chatController.updateStatus);
router.get('/users/online', chatController.getOnlineUsers);

// Admin routes
router.use(authorize('admin', 'moderator'));

// Chat moderation
router.post('/rooms/:id/mute/:userId', chatController.muteUser);
router.post('/rooms/:id/unmute/:userId', chatController.unmuteUser);
router.post('/rooms/:id/ban/:userId', chatController.banUser);
router.post('/rooms/:id/unban/:userId', chatController.unbanUser);

// Chat analytics
router.get('/analytics/overview', chatController.getChatAnalytics);
router.get('/analytics/rooms', chatController.getRoomAnalytics);
router.get('/analytics/users', chatController.getUserAnalytics);

module.exports = router; 