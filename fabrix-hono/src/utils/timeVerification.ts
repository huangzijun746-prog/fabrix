import { date } from "../lib/dayjs.js";

export default function timeVerification(timestamp:number, expireTime:number){
    const now = (date as any)().unix()
    return (now - timestamp) < expireTime;
}