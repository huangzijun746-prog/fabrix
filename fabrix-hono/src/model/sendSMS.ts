/**
 * 短信发送模块
 */
import crypto from 'crypto';
import http from 'http';
import querystring from 'querystring';

export function sendSMS(phoneNumber: string, message: string, callback: { (err: Error | null, result: string | null): void }) {
    const smsPassword = process.env.SMS_PASSWORD;
    const smsUsername = process.env.SMS_USERNAME;
    const smsAPI = process.env.SMS_API;

    if (!smsPassword || !smsUsername || !smsAPI) {
        throw new Error('SMS未配置');
    }

    const md5 = crypto.createHash('md5');
    const pass = md5.update(smsPassword).digest('hex');

    const data = {
        'u': smsUsername,
        'p': pass,
        'm': phoneNumber,
        'c': message
    }

    const sendmsg = querystring.stringify(data);
    const options = {
        hostname: smsAPI,
        path: '/sms?' + sendmsg,
        method: 'GET'
    }
    const req = http.request(options, function (res) {
        res.setEncoding('utf-8');
        res.on('data', function (result) {
            statusStr(result)
            if (callback) callback(null, result);
        });
    });
    req.on('error', function (err) {
        if (callback) callback(err, null);
    });
    req.end();
}

function statusStr(result: string) {
    switch (result) {
        case '0':
            console.log('短信发送成功')
            break
        case '-1':
            console.log('参数不全')
            break
        case '-2':
            console.log('服务器空间不支持,请确认支持curl或者fsocket，联系您的空间商解决或者更换空间！')
            break
        case '30':
            console.log('密码错误')
            break
        case '40':
            console.log('账户不存在')
            break
        case '41':
            console.log('余额不足')
            break
        case '42':
            console.log('账户已过期')
            break
        case '43':
            console.log('IP地址限制')
            break
        case '50':
            console.log('内容含有敏感字')
            break
    }
}