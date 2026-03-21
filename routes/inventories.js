const express = require('express');
let router = express.Router();
let inventorySchema = require('../schemas/inventories');

// GET all inventories (join product)
router.get('/', async (req, res) => {
    try {
        let result = await inventorySchema.find().populate({
            path: 'product',
            select: 'title slug price images category'
        });
        res.send(result);
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

// GET inventory by ID (join product)
router.get('/:id', async (req, res) => {
    try {
        let result = await inventorySchema.findById(req.params.id).populate({
            path: 'product',
            select: 'title slug price images category'
        });
        if (result) {
            res.send(result);
        } else {
            res.status(404).send({ message: 'INVENTORY NOT FOUND' });
        }
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

// POST /add-stock - tăng stock
router.post('/add-stock', async (req, res) => {
    try {
        const { product, quantity } = req.body;
        if (!product || !quantity || quantity <= 0) {
            return res.status(400).send({ message: 'Invalid product or quantity' });
        }
        let inventory = await inventorySchema.findOne({ product });
        if (!inventory) {
            return res.status(404).send({ message: 'INVENTORY NOT FOUND FOR THIS PRODUCT' });
        }
        inventory.stock += quantity;
        await inventory.save();
        res.send({ message: 'Stock added successfully', inventory });
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

// POST /remove-stock - giảm stock
router.post('/remove-stock', async (req, res) => {
    try {
        const { product, quantity } = req.body;
        if (!product || !quantity || quantity <= 0) {
            return res.status(400).send({ message: 'Invalid product or quantity' });
        }
        let inventory = await inventorySchema.findOne({ product });
        if (!inventory) {
            return res.status(404).send({ message: 'INVENTORY NOT FOUND FOR THIS PRODUCT' });
        }
        if (inventory.stock < quantity) {
            return res.status(400).send({ message: 'Not enough stock', available: inventory.stock });
        }
        inventory.stock -= quantity;
        await inventory.save();
        res.send({ message: 'Stock removed successfully', inventory });
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

// POST /reservation - giảm stock, tăng reserved
router.post('/reservation', async (req, res) => {
    try {
        const { product, quantity } = req.body;
        if (!product || !quantity || quantity <= 0) {
            return res.status(400).send({ message: 'Invalid product or quantity' });
        }
        let inventory = await inventorySchema.findOne({ product });
        if (!inventory) {
            return res.status(404).send({ message: 'INVENTORY NOT FOUND FOR THIS PRODUCT' });
        }
        if (inventory.stock < quantity) {
            return res.status(400).send({ message: 'Not enough stock to reserve', available: inventory.stock });
        }
        inventory.stock -= quantity;
        inventory.reserved += quantity;
        await inventory.save();
        res.send({ message: 'Reservation successful', inventory });
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

// POST /sold - giảm reserved, tăng soldCount
router.post('/sold', async (req, res) => {
    try {
        const { product, quantity } = req.body;
        if (!product || !quantity || quantity <= 0) {
            return res.status(400).send({ message: 'Invalid product or quantity' });
        }
        let inventory = await inventorySchema.findOne({ product });
        if (!inventory) {
            return res.status(404).send({ message: 'INVENTORY NOT FOUND FOR THIS PRODUCT' });
        }
        if (inventory.reserved < quantity) {
            return res.status(400).send({ message: 'Not enough reserved stock to sell', available: inventory.reserved });
        }
        inventory.reserved -= quantity;
        inventory.soldCount += quantity;
        await inventory.save();
        res.send({ message: 'Sold successfully', inventory });
    } catch (error) {
        res.status(500).send({ message: 'SOMETHING WENT WRONG', error: error.message });
    }
});

module.exports = router;
