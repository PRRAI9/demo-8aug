function write(stream: NodeJS.WriteStream, level: string, message: string): void {
  stream.write(`${new Date().toISOString()} [${level}] ${message}\n`);
}

export const logger = {
  info(message: string): void {
    write(process.stdout, "info", message);
  },
  error(message: string): void {
    write(process.stderr, "error", message);
  },
};
