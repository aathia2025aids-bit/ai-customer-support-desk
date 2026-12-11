module.exports = (v, status = 404, message = "Record not found") => {
  if (!v) throw Object.assign(new Error(message), { status });
  return v;
};
