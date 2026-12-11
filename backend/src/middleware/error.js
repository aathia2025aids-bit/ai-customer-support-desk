module.exports = (e, req, res, next) => {
  const status =
    e.name === "ZodError" || e.name === "CastError"
      ? 400
      : e.code === 11000 || e.name === "VersionError"
        ? 409
        : e.status || 500;
  if (status >= 500 && process.env.NODE_ENV !== "test")
    console.error("Request failed", status);
  res.status(status).json({
    error:
      e.issues?.map((i) => i.path.join(".") + " " + i.message).join(", ") ||
      (status === 409
        ? "Duplicate or changed record. Refresh and retry."
        : status === 500
          ? "Database or server error"
          : status === 503
            ? "Service unavailable. Check model or index settings."
            : status === 400
              ? "Invalid request"
              : e.message),
  });
};
