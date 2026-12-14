const formatTimestamp = () => new Date().toISOString();

const logger = {
  info(message, meta = null) {
    const base = `[${formatTimestamp()}] [INFO] ${message}`;
    console.log(meta ? `${base} ${JSON.stringify(meta)}` : base);
  },
  warn(message, meta = null) {
    const base = `[${formatTimestamp()}] [WARN] ${message}`;
    console.warn(meta ? `${base} ${JSON.stringify(meta)}` : base);
  },
  error(message, meta = null) {
    const base = `[${formatTimestamp()}] [ERROR] ${message}`;
    console.error(meta ? `${base} ${JSON.stringify(meta)}` : base);
  },
};

export default logger;
