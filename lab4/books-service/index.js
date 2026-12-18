const express = require('express');
const { sequelize, Book } = require('./db');
const { requireAuth } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3001;
app.use(express.json());

app.get('/api/books', async (req, res) => {
    res.json(await Book.findAll());
});

app.get('/api/books/:bookId', async (req, res) => {
    const book = await Book.findByPk(req.params.bookId);
    if (!book) return res.status(404).json({ error: 'Nie ma takiej książki' });
    res.json(book);
});

app.post('/api/books', requireAuth, async (req, res) => {
    const { title, author, year } = req.body || {};
    const isText = (v) => typeof v === 'string' && v.trim() !== '';
    if (!isText(title) || !isText(author) || !Number.isInteger(year)) {
        return res.status(400).json({ error: 'Wymagane: title, author (tekst), year (liczba całkowita)' });
    }
    const book = await Book.create({ title, author, year });
    res.status(201).json({ id: book.id });
});

app.delete('/api/books/:bookId', requireAuth, async (req, res) => {
    const deleted = await Book.destroy({ where: { id: req.params.bookId } });
    if (!deleted) return res.status(404).json({ error: 'Nie ma takiej książki' });
    res.status(204).end();
});

app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Błąd serwera' : 'Nieprawidłowe zapytanie' });
});

sequelize.sync().then(() => {
    app.listen(PORT, () => console.log(`books-service: http://localhost:${PORT}`));
});
