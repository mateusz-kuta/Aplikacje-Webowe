const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'lab4-dev-secret';

function requireAuth(req, res, next) {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Brak tokenu' });
    }
    try {
        req.user = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        next();
    } catch {
        res.status(401).json({ error: 'Nieprawidłowy lub wygasły token' });
    }
}

module.exports = { requireAuth };
