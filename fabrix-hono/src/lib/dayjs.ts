import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore.js';
import localeData from 'dayjs/plugin/localeData.js'
import 'dayjs/locale/zh-cn.js';

(dayjs as any).extend(utc);
(dayjs as any).extend(timezone);
(dayjs as any).extend(isSameOrBefore);
(dayjs as any).extend(localeData);

(dayjs as any).locale('zh-cn');
(dayjs as any).tz.setDefault('Asia/Shanghai');

export const date = dayjs;
export default dayjs;