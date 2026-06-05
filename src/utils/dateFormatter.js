const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const formatTime = (date) => new Date(date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const formatDateTime = (date) => `${formatDate(date)} ${formatTime(date)}`;
const daysUntil = (date) => Math.ceil((new Date(date) - Date.now()) / (1000 * 60 * 60 * 24));
const isOverdue = (date) => new Date(date) < new Date();
const addDays = (date, days) => { const d = new Date(date); d.setDate(d.getDate() + days); return d; };

module.exports = { formatDate, formatTime, formatDateTime, daysUntil, isOverdue, addDays };
