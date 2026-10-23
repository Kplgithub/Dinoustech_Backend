module.exports = {
  apps: [
    {
      name: "dinoustech-admin",
      script: "./index.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      time: true,
      env: {
        NODE_ENV: "prod",
      },
      env_production: {
        NODE_ENV: "prod",
      },
      env_staging: {
        NODE_ENV: "staging",
      },
      env_local: {
        NODE_ENV: "local",
      },
    },
    {
      name: "dinoustech-api",
      script: "./api.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      time: true,
      env: {
        NODE_ENV: "prod",
      },
      env_production: {
        NODE_ENV: "prod",
      },
      env_staging: {
        NODE_ENV: "staging",
      },
      env_local: {
        NODE_ENV: "local",
      },
    },
    {
      name: "dinoustech-employee",
      script: "./server.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
      time: true,
      env: {
        NODE_ENV: "prod",
      },
      env_production: {
        NODE_ENV: "prod",
      },
      env_staging: {
        NODE_ENV: "staging",
      },
      env_local: {
        NODE_ENV: "local",
      },
    },
  ],
};
