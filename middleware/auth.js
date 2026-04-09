const jwt = require('jsonwebtoken');

function checkToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: 'No token found' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'No token found' });
  }

  try {
    const userData = jwt.verify(token, process.env.JWT_SECRET);
    // Always store id as a string to ensure consistent comparison with MongoDB string fields
    req.user = {
      id: userData.id ? userData.id.toString() : userData._id ? userData._id.toString() : null,
      name: userData.name,
      email: userData.email
    };
    if (!req.user.id) {
      return res.status(401).json({ message: 'Invalid token payload' });
    }
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token is not valid' });
  }
}

module.exports = checkToken;
