/**
 * ScheduleModal — 添加/编辑日程弹窗
 */
import { useState, useEffect } from "react";
import {
    Modal, ModalContent, ModalHeader, ModalBody, ModalFooter,
} from "@heroui/modal";
import { Button } from "@heroui/button";
import { Input, Textarea } from "@heroui/input";
import { Select, SelectItem } from "@heroui/select";
import type { CreateScheduleBody } from "@/api/feed";
import type { ScheduleEvent } from "@/api/types";

interface ScheduleModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (body: CreateScheduleBody) => Promise<void>;
    onDelete?: (id: string) => Promise<void>;
    /** 编辑时传入已有数据 */
    editItem?: ScheduleEvent | null;
}

const TYPES = [
    { key: "personal", label: "个人" },
    { key: "work", label: "工作" },
    { key: "social", label: "社交" },
] as const;

function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export default function ScheduleModal({ isOpen, onClose, onSubmit, onDelete, editItem }: ScheduleModalProps) {
    const [title, setTitle] = useState("");
    const [date, setDate] = useState(todayStr());
    const [startTime, setStartTime] = useState("");
    const [endTime, setEndTime] = useState("");
    const [type, setType] = useState<"work" | "social" | "personal">("personal");
    const [note, setNote] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [deleting, setDeleting] = useState(false);

    // 编辑模式时填充数据
    useEffect(() => {
        if (editItem) {
            setTitle(editItem.label);
            // parse time field: could be "14:00", "14:00 - 16:00" or "全天"
            const timeParts = editItem.time.split(" - ");
            setStartTime(timeParts[0] === "全天" ? "" : timeParts[0] ?? "");
            setEndTime(timeParts[1] ?? "");
            setType(editItem.type);
            setDate(editItem.date ?? todayStr());
        } else {
            setTitle("");
            setStartTime("");
            setEndTime("");
            setType("personal");
            setNote("");
            setDate(todayStr());
        }
    }, [editItem, isOpen]);

    const handleSubmit = async () => {
        if (!title.trim()) return;
        setSubmitting(true);
        try {
            await onSubmit({
                title: title.trim(),
                date,
                startTime: startTime || undefined,
                endTime: endTime || undefined,
                type,
                note: note || undefined,
            });
            onClose();
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!editItem || !onDelete) return;
        setDeleting(true);
        try {
            await onDelete(editItem.id);
            onClose();
        } finally {
            setDeleting(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} size="md" placement="center">
            <ModalContent>
                <ModalHeader className="text-base">
                    {editItem ? "编辑日程" : "添加日程"}
                </ModalHeader>
                <ModalBody className="space-y-3">
                    <Input
                        label="标题"
                        placeholder="例如：下午茶会议"
                        value={title}
                        onValueChange={setTitle}
                        isRequired
                        size="sm"
                    />
                    <Input
                        label="日期"
                        type="date"
                        value={date}
                        onValueChange={setDate}
                        size="sm"
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <Input
                            label="开始时间"
                            type="time"
                            value={startTime}
                            onValueChange={setStartTime}
                            size="sm"
                        />
                        <Input
                            label="结束时间"
                            type="time"
                            value={endTime}
                            onValueChange={setEndTime}
                            size="sm"
                        />
                    </div>
                    <Select
                        label="类型"
                        selectedKeys={new Set([type])}
                        onSelectionChange={(keys) => {
                            const v = Array.from(keys)[0] as string;
                            if (v) setType(v as "work" | "social" | "personal");
                        }}
                        size="sm"
                    >
                        {TYPES.map((t) => (
                            <SelectItem key={t.key}>{t.label}</SelectItem>
                        ))}
                    </Select>
                    <Textarea
                        label="备注"
                        placeholder="可选"
                        value={note}
                        onValueChange={setNote}
                        maxRows={3}
                        size="sm"
                    />
                </ModalBody>
                <ModalFooter className="flex justify-between">
                    <div>
                        {editItem && onDelete && (
                            <Button
                                size="sm"
                                color="danger"
                                variant="light"
                                isLoading={deleting}
                                onPress={handleDelete}
                            >
                                删除
                            </Button>
                        )}
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" variant="flat" onPress={onClose}>
                            取消
                        </Button>
                        <Button
                            size="sm"
                            color="primary"
                            isLoading={submitting}
                            isDisabled={!title.trim()}
                            onPress={handleSubmit}
                        >
                            {editItem ? "保存" : "添加"}
                        </Button>
                    </div>
                </ModalFooter>
            </ModalContent>
        </Modal>
    );
}
