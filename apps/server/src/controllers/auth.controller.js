const jwt = require('jsonwebtoken');
const User = require('../models/User');

const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    let user = await User.findOne({ email });
    
    // Auto-provision demo accounts if they try to log in and don't exist
    if (!user && email.includes('demo.com')) {
      let role = 'BUSINESS';
      if (email.includes('agent')) role = 'AGENT';
      if (email.includes('admin')) role = 'ADMIN';
      user = await User.create({ email, password, name: `Demo ${role}`, role });
    }

    if (!user) return res.status(400).json({ error: 'User not found' });
    
    // Hardcoded simple verification for scaffolding MVP
    if (user.password !== password) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET || 'nexus_super_secret', { expiresIn: '1d'});
    return res.json({ token, role: user.role, user: { id: user._id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Database access failed', details: err.message });
  }
};

const register = async (req, res) => {
  const { email, password, name, role } = req.body;
  try {
    // Validate required fields
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    const user = await User.create({ 
      email, 
      password, 
      name, 
      role: role || 'BUSINESS' 
    });
    
    const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET || 'nexus_super_secret', { expiresIn: '1d'});
    res.status(201).json({ user, token });
  } catch(err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Registration failed', details: err.message });
  }
};

module.exports = { login, register };
