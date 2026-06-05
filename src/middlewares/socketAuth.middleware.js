const { verifyToken } = require('../utils/generateToken');
const User = require('../models/User.model');
const logger = require('../utils/logger');
const Student = require('../models/Student.model');

const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) return next(new Error('Authentication required'));

    const decoded = verifyToken(token);
    

    const user = await User.findById(decoded.id)
    .select('name email role department');

    let semester = null;
    let section = null;

    if(user.role === 'student'){
      const student = await Student.findOne({
          user: user._id
      });

      if(student){
          semester = student.semester;
          section = student.section;
      }
    }

    socket.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      semester,
      section
    };
        if (!user) return next(new Error('User not found'));

        socket.user = { id: user._id.toString(), name: user.name, email: user.email, role: user.role, department: user.department };
        next();
      } catch (err) {
        logger.warn(`Socket auth failed: ${err.message}`);
        next(new Error('Invalid token'));
      }
    };

    module.exports = { socketAuthMiddleware };
