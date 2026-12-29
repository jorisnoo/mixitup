# List available recipes
default:
    @just --list

# Install dependencies
install:
    npm install

# Update dependencies
update:
    npm update

# Build for production
build:
    npm run build

# Run tests
test:
    npm test

# Run all checks
check: test

# Run the checks GitHub runs, with the installed dependencies
verify:
    npm run check
    # The committed dist must match the source
    git diff --exit-code -- dist
