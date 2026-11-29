const express = require('express');
const { authenticate } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

function createContactRouter(contactService) {
  const router = express.Router();

  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const contacts = await contactService.getContacts(req.user.userId);
      return res.status(200).json(contacts);
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const { wallet_number, alias } = req.body;
      if (!wallet_number || !alias) {
        throw new AppError(400, 'VALIDATION_ERROR', 'wallet_number dan alias wajib diisi');
      }

      const contact = await contactService.addContact(req.user.userId, {
        wallet_number,
        alias,
      });
      return res.status(201).json(contact);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const result = await contactService.deleteContact(req.user.userId, req.params.id);
      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = createContactRouter;
