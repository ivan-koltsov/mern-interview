const express = require('express');
const { body, query } = require('express-validator');
const productController = require('../controllers/productController');
const { protect, authorize, optionalAuth } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

// Validation rules
const createProductValidation = [
  body('name')
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Product name must be between 3 and 100 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Description must be between 10 and 1000 characters'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required'),
  body('stock')
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),
];

const updateProductValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage('Product name must be between 3 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Description must be between 10 and 1000 characters'),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock must be a non-negative integer'),
];

const reviewValidation = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  body('comment')
    .optional()
    .trim()
    .isLength({ min: 10, max: 500 })
    .withMessage('Comment must be between 10 and 500 characters'),
];

// Public routes
router.get('/', optionalAuth, productController.getProducts);
router.get('/:id', optionalAuth, productController.getProduct);
router.get('/:id/reviews', optionalAuth, productController.getProductReviews);
router.get('/category/:category', optionalAuth, productController.getProductsByCategory);
router.get('/search', optionalAuth, productController.searchProducts);

// Protected routes
router.use(protect);

// Product reviews
router.post('/:id/reviews', reviewValidation, validate, productController.createReview);
router.put('/:id/reviews/:reviewId', reviewValidation, validate, productController.updateReview);
router.delete('/:id/reviews/:reviewId', productController.deleteReview);

// Wishlist
router.post('/:id/wishlist', productController.addToWishlist);
router.delete('/:id/wishlist', productController.removeFromWishlist);
router.get('/wishlist/items', productController.getWishlistItems);

// Admin routes
router.use(authorize('admin'));

// Product management
router.post('/', createProductValidation, validate, productController.createProduct);
router.put('/:id', updateProductValidation, validate, productController.updateProduct);
router.delete('/:id', productController.deleteProduct);

// Product images
router.post('/:id/images', productController.uploadProductImages);
router.delete('/:id/images/:imageId', productController.deleteProductImage);

// Inventory management
router.patch('/:id/stock', productController.updateStock);
router.post('/:id/restock', productController.restockProduct);

// Product categories
router.post('/categories', productController.createCategory);
router.put('/categories/:id', productController.updateCategory);
router.delete('/categories/:id', productController.deleteCategory);

// Product analytics
router.get('/analytics/overview', productController.getProductAnalytics);
router.get('/analytics/top-selling', productController.getTopSellingProducts);
router.get('/analytics/low-stock', productController.getLowStockProducts);

module.exports = router; 