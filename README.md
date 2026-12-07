# Equipment Daddy

## Description

This is a NestJS project for managing equipment services.

## Project setup

To set up the project, follow these steps:

1. Clone the repository:

```bash
git clone <repository-url>
cd <repository-directory>
```

2. Install the dependencies:

```bash
yarn install
```

## Running the project

### Development mode

- To run the project in development mode, use the following command:

generate prisma schema and types

```bash
yarn generate
```

start the development sever

```bash
yarn start:dev
```

This will start the NestJS application with hot-reloading enabled.

### Production mode

To run the project in production mode, follow these steps:

1. Build the project:

```bash
yarn  generate
```

And then:

```bash
yarn  build
```

2. Start the built project:

```bash
yarn start:prod
```

This will start the NestJS application using the compiled output.

## Committing Changes

To commit changes, use the following command instead of git commit:

```bash
npm run commit
```

This will run pre commit hooks, run linter and if all linting checks are passed, it'll guide you through the commit process using Commitizen.
# technician-service-platform-backend
