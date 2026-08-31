// lib/errors.js
// Custom error classes for CRUD operations, so the central error handler
// in server.js can distinguish them from query-parsing errors and respond
// with the appropriate HTTP status code.

class ValidationError extends Error {}
class NotFoundError extends Error {}

module.exports = { ValidationError, NotFoundError };