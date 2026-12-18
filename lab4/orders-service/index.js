const express = require('express');
const { sequelize, Order } = require('./db');
const { requireAuth } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3002;
const BOOKS_URL = process.env.BOOKS_URL || 'http://localhost:3001';
app.use(express.json());

const isPositiveInt = (v) => Number.isInteger(v) && v > 0;

async function bookExists(bookId) {
    const response = await fetch(`${BOOKS_URL}/api/books/${bookId}`, {
        signal: AbortSignal.timeout(3000),
    });
    if (response.status === 404) return false;
    if (!response.ok) throw new Error(`books-service: ${response.status}`);
    return true;
}

async function checkBook(bookId, res) {
    try {
        if (await bookExists(bookId)) return true;
        res.status(404).json({ error: 'Nie ma takiej książki' });
    } catch {
        res.status(503).json({ error: 'Serwis książek jest niedostępny' });
    }
    return false;
}

app.get('/api/orders/:userId', async (req, res) => {
    res.json(await Order.findAll({ where: { userId: req.params.userId } }));
});

app.post('/api/orders', requireAuth, async (req, res) => {
    const { userId, bookId, quantity } = req.body || {};
    if (![userId, bookId, quantity].every(isPositiveInt)) {
        return res.status(400).json({ error: 'Wymagane: userId, bookId, quantity (liczby całkowite > 0)' });
    }
    if (!(await checkBook(bookId, res))) return;
    const order = await Order.create({ userId, bookId, quantity });
    res.status(201).json({ id: order.id });
});

app.patch('/api/orders/:orderId', requireAuth, async (req, res) => {
    const changes = {};
    for (const field of ['bookId', 'quantity']) {
        if (req.body?.[field] === undefined) continue;
        if (!isPositiveInt(req.body[field])) {
            return res.status(400).json({ error: `${field} musi być liczbą całkowitą > 0` });
        }
        changes[field] = req.body[field];
    }
    if (Object.keys(changes).length === 0) {
        return res.status(400).json({ error: 'Podaj quantity i/lub bookId' });
    }
    const order = await Order.findByPk(req.params.orderId);
    if (!order) return res.status(404).json({ error: 'Nie ma takiego zamówienia' });
    if (changes.bookId && !(await checkBook(changes.bookId, res))) return;
    res.json(await order.update(changes));
});

app.delete('/api/orders/:orderId', requireAuth, async (req, res) => {
    const deleted = await Order.destroy({ where: { id: req.params.orderId } });
    if (!deleted) return res.status(404).json({ error: 'Nie ma takiego zamówienia' });
    res.status(204).end();
});

app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Błąd serwera' : 'Nieprawidłowe zapytanie' });
});

sequelize.sync().then(() => {
    app.listen(PORT, () => console.log(`orders-service: http://localhost:${PORT}`));
});
