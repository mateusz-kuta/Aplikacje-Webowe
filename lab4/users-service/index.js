const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { UniqueConstraintError } = require('sequelize');
const { sequelize, User } = require('./db');

const app = express();
const PORT = process.env.PORT || 3003;
const JWT_SECRET = process.env.JWT_SECRET || 'lab4-dev-secret';
app.use(express.json());

function readCredentials(body) {
    const { email, password } = body || {};
    if (typeof email !== 'string' || typeof password !== 'string') return null;
    if (!email.includes('@') || password.length === 0) return null;
    return { email: email.trim().toLowerCase(), password };
}

app.post('/api/register', async (req, res) => {
    const credentials = readCredentials(req.body);
    if (!credentials) return res.status(400).json({ error: 'Wymagane: poprawny email i password' });
    try {
        const user = await User.create({
            email: credentials.email,
            password: await bcrypt.hash(credentials.password, 10),
        });
        res.status(201).json({ id: user.id });
    } catch (err) {
        if (err instanceof UniqueConstraintError) {
            return res.status(409).json({ error: 'Ten email jest już zajęty' });
        }
        throw err;
    }
});

app.post('/api/login', async (req, res) => {
    const credentials = readCredentials(req.body);
    if (!credentials) return res.status(400).json({ error: 'Wymagane: email i password' });
    const user = await User.findOne({ where: { email: credentials.email } });

    if (!user || !(await bcrypt.compare(credentials.password, user.password))) {
        return res.status(401).json({ error: 'Zły email lub hasło' });
    }
    const token = jwt.sign({ sub: String(user.id), email: user.email }, JWT_SECRET, { expiresIn: '1h' });
    res.json({ token });
});


app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Błąd serwera' : 'Nieprawidłowe zapytanie' });
});

sequelize.sync().then(() => {
    app.listen(PORT, () => console.log(`users-service: http://localhost:${PORT}`));
});
