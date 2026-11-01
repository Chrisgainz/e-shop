function adminAuth(req, res, next) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const providedPassword = req.headers["x-admin-password"];

  if (!adminPassword) {
    return res.status(500).json({
      error: "Admin authentication is not configured.",
    });
  }

  if (providedPassword !== adminPassword) {
    return res.status(401).json({
      error: "Ogiltigt administratörslösenord.",
    });
  }

  next();
}

export default adminAuth;
