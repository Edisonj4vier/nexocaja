export default () => ({
  port: Number.parseInt(process.env.PORT ?? '3000', 10),
  corsOrigins: (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:4173,http://localhost:80,http://localhost'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});
