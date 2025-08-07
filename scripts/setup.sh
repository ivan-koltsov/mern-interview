#!/bin/bash

# MERN Interview Project Setup Script
# This script sets up the complete development environment

set -e

echo "🚀 Setting up MERN Interview Project..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Node.js is installed
check_node() {
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js 16 or higher."
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 16 ]; then
        print_error "Node.js version 16 or higher is required. Current version: $(node -v)"
        exit 1
    fi
    
    print_success "Node.js version: $(node -v)"
}

# Check if npm is installed
check_npm() {
    if ! command -v npm &> /dev/null; then
        print_error "npm is not installed."
        exit 1
    fi
    
    print_success "npm version: $(npm -v)"
}

# Check if Docker is installed
check_docker() {
    if ! command -v docker &> /dev/null; then
        print_warning "Docker is not installed. Some features may not work."
        return 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        print_warning "Docker Compose is not installed. Some features may not work."
        return 1
    fi
    
    print_success "Docker version: $(docker --version)"
    print_success "Docker Compose version: $(docker-compose --version)"
    return 0
}

# Create necessary directories
create_directories() {
    print_status "Creating necessary directories..."
    
    mkdir -p logs
    mkdir -p uploads
    mkdir -p client/src/components
    mkdir -p client/src/pages
    mkdir -p client/src/hooks
    mkdir -p client/src/services
    mkdir -p client/src/store
    mkdir -p client/src/utils
    mkdir -p client/src/assets
    mkdir -p client/public
    
    print_success "Directories created successfully"
}

# Install backend dependencies
install_backend_deps() {
    print_status "Installing backend dependencies..."
    
    if [ -f "package.json" ]; then
        npm install
        print_success "Backend dependencies installed"
    else
        print_error "package.json not found in root directory"
        exit 1
    fi
}

# Install frontend dependencies
install_frontend_deps() {
    print_status "Installing frontend dependencies..."
    
    if [ -f "client/package.json" ]; then
        cd client
        npm install
        cd ..
        print_success "Frontend dependencies installed"
    else
        print_warning "client/package.json not found. Frontend setup may be incomplete."
    fi
}

# Setup environment file
setup_env() {
    print_status "Setting up environment configuration..."
    
    if [ ! -f ".env" ]; then
        if [ -f "env.example" ]; then
            cp env.example .env
            print_success "Environment file created from template"
            print_warning "Please edit .env file with your configuration"
        else
            print_warning "env.example not found. Please create .env file manually."
        fi
    else
        print_success "Environment file already exists"
    fi
}

# Start Docker services
start_docker_services() {
    if check_docker; then
        print_status "Starting Docker services..."
        
        # Start MongoDB and Redis
        docker-compose up -d mongodb redis
        
        # Wait for services to be ready
        print_status "Waiting for services to be ready..."
        sleep 10
        
        # Check if services are running
        if docker-compose ps | grep -q "Up"; then
            print_success "Docker services started successfully"
        else
            print_error "Failed to start Docker services"
            exit 1
        fi
    else
        print_warning "Docker not available. Please start MongoDB and Redis manually."
    fi
}

# Create initial data
create_initial_data() {
    print_status "Creating initial data..."
    
    # Create admin user
    node -e "
    const mongoose = require('mongoose');
    const User = require('./server/models/User');
    
    async function createAdminUser() {
        try {
            await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/mern-interview');
            
            const adminUser = await User.findOne({ email: 'admin@example.com' });
            if (!adminUser) {
                await User.create({
                    email: 'admin@example.com',
                    password: 'Admin123!',
                    firstName: 'Admin',
                    lastName: 'User',
                    role: 'admin',
                    isEmailVerified: true,
                    isActive: true
                });
                console.log('Admin user created successfully');
            } else {
                console.log('Admin user already exists');
            }
            
            await mongoose.disconnect();
        } catch (error) {
            console.error('Error creating admin user:', error);
        }
    }
    
    createAdminUser();
    "
    
    print_success "Initial data created"
}

# Run tests
run_tests() {
    print_status "Running tests..."
    
    if [ -f "package.json" ]; then
        npm test -- --passWithNoTests
        print_success "Tests completed"
    else
        print_warning "No tests found"
    fi
}

# Build frontend
build_frontend() {
    print_status "Building frontend..."
    
    if [ -f "client/package.json" ]; then
        cd client
        npm run build
        cd ..
        print_success "Frontend built successfully"
    else
        print_warning "Frontend build skipped - client/package.json not found"
    fi
}

# Display setup completion
display_completion() {
    echo ""
    echo "🎉 MERN Interview Project setup completed!"
    echo ""
    echo "📋 Next steps:"
    echo "1. Edit .env file with your configuration"
    echo "2. Start the development servers:"
    echo "   npm run dev"
    echo ""
    echo "🌐 Access the application:"
    echo "   Frontend: http://localhost:3000"
    echo "   Backend API: http://localhost:5000"
    echo "   API Documentation: http://localhost:5000/api-docs"
    echo ""
    echo "👤 Default admin credentials:"
    echo "   Email: admin@example.com"
    echo "   Password: Admin123!"
    echo ""
    echo "📚 Documentation:"
    echo "   README.md - Project overview and setup"
    echo "   INTERVIEW_TASKS.md - Detailed interview tasks"
    echo ""
    echo "🔧 Available scripts:"
    echo "   npm run dev - Start development servers"
    echo "   npm run build - Build for production"
    echo "   npm test - Run tests"
    echo "   npm run lint - Run linting"
    echo ""
}

# Main setup function
main() {
    echo "=========================================="
    echo "MERN Interview Project Setup"
    echo "=========================================="
    echo ""
    
    # Check prerequisites
    check_node
    check_npm
    check_docker
    
    # Setup project
    create_directories
    install_backend_deps
    install_frontend_deps
    setup_env
    start_docker_services
    
    # Wait a bit for services to be ready
    sleep 5
    
    # Create initial data
    create_initial_data
    
    # Run tests
    run_tests
    
    # Build frontend
    build_frontend
    
    # Display completion
    display_completion
}

# Run main function
main "$@" 