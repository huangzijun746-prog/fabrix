export class BusinessException extends Error {
  constructor(
    public message: string,
    public status: number = 400,
    public type?: '' | 'report',
    public data?: any,
    public code?: string
  ) {
    super(message);
    this.name = 'BusinessException';
  }
}