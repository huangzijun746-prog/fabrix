/**
 * 用户日程服务
 */
import { eq, and, gte } from 'drizzle-orm';
import { db } from '../repositories/pg-client.js';
import { schedules } from '../repositories/schema/index.js';
import { BusinessException } from '../lib/exceptions.js';

export interface CreateScheduleBody {
    title: string;
    date: string;
    startTime?: string;
    endTime?: string;
    type?: string;
    note?: string;
}

export interface UpdateScheduleBody {
    title?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
    type?: string;
    note?: string;
}

/** 本地日期 YYYY-MM-DD（避免 UTC 时区导致跨天偏移） */
function formatDate(d: Date = new Date()): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function toEvent(r: {
    id: string;
    date: string | Date;
    startTime: string | null;
    endTime: string | null;
    title: string;
    type: string | null;
}) {
    return {
        id: r.id,
        date: typeof r.date === 'string' ? r.date : formatDate(r.date),
        time: r.startTime
            ? r.endTime
                ? `${r.startTime} - ${r.endTime}`
                : r.startTime
            : '全天',
        label: r.title,
        type: (r.type ?? 'personal') as 'work' | 'social' | 'personal',
    };
}

export default new class ScheduleService {

    /** 获取用户今日及未来日程（近期） */
    async getUpcomingSchedule(userId: string) {
        const today = formatDate();
        const rows = await db
            .select()
            .from(schedules)
            .where(and(eq(schedules.userId, userId), gte(schedules.date, today)))
            .orderBy(schedules.date, schedules.startTime)
            .limit(20);

        return rows.map((r) => toEvent(r));
    }

    /** 获取用户指定日期日程 */
    async getSchedules(userId: string, date?: string) {
        const d = date ?? formatDate();
        const rows = await db
            .select()
            .from(schedules)
            .where(and(eq(schedules.userId, userId), eq(schedules.date, d)))
            .orderBy(schedules.startTime);
        return rows;
    }

    /** 创建日程 */
    async createSchedule(userId: string, body: CreateScheduleBody) {
        if (!body.title?.trim()) throw new BusinessException('日程标题不能为空', 400);
        if (!body.date) throw new BusinessException('日期不能为空', 400);

        const [row] = await db
            .insert(schedules)
            .values({
                userId,
                title: body.title.trim(),
                date: body.date,
                startTime: body.startTime ?? null,
                endTime: body.endTime ?? null,
                type: body.type ?? 'personal',
                note: body.note ?? null,
            })
            .returning();

        return row;
    }

    /** 更新日程 */
    async updateSchedule(userId: string, id: string, body: UpdateScheduleBody) {
        const [existing] = await db
            .select({ id: schedules.id })
            .from(schedules)
            .where(and(eq(schedules.id, id), eq(schedules.userId, userId)))
            .limit(1);
        if (!existing) throw new BusinessException('日程不存在', 404);

        const patch: Record<string, any> = { updatedAt: new Date() };
        if (body.title !== undefined) patch.title = body.title.trim();
        if (body.date !== undefined) patch.date = body.date;
        if (body.startTime !== undefined) patch.startTime = body.startTime;
        if (body.endTime !== undefined) patch.endTime = body.endTime;
        if (body.type !== undefined) patch.type = body.type;
        if (body.note !== undefined) patch.note = body.note;

        const [updated] = await db
            .update(schedules)
            .set(patch)
            .where(eq(schedules.id, id))
            .returning();
        return updated;
    }

    /** 删除日程 */
    async deleteSchedule(userId: string, id: string) {
        const rows = await db
            .delete(schedules)
            .where(and(eq(schedules.id, id), eq(schedules.userId, userId)))
            .returning({ id: schedules.id });
        if (!rows.length) throw new BusinessException('日程不存在', 404);
    }
};