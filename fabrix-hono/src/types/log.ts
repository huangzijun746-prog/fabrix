export type LogBlock = {
    separator: string;
    time: string;
    method: string;
    path: string;
    status: number;
    message: any;
    duration: string;
    requestId: string;
    ip: string;
};