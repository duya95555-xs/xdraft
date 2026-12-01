/*
 * xdraft - 画布缩放条
 *
 * 悬浮在画布右下角的缩放控件(需求 1.0.4-3):
 *   [−] [ 85% ] [+] [回中心]
 * 百分比可直接键入数字回车生效;「回中心」= 内容适配视口并居中(control.reset)。
 * Ctrl(⌘)+滚轮缩放由 Canvas 的 doWheelScroll 处理,不在本组件内。
*/

import { AimOutlined, MinusOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Tooltip } from 'antd';
import * as React from 'react';
import { Control } from '@app/core';
import { texts } from '@app/texts';

export interface ZoomBarProps {
    // The current zoom level (1 = 100%).
    zoom: number;

    // The canvas control.
    control: Control;
}

export const ZoomBar = React.memo((props: ZoomBarProps) => {
    const { control, zoom } = props;

    // 编辑中的输入串;null = 未编辑,显示当前缩放值。
    const [editing, setEditing] = React.useState<string | null>(null);

    const percent = Math.round(zoom * 100);

    const doCommit = React.useCallback(() => {
        setEditing(current => {
            if (current !== null) {
                const value = parseFloat(current.replace('%', '').trim());

                if (isFinite(value) && value > 0) {
                    control.setZoom(value / 100);
                }
            }

            return null;
        });
    }, [control]);

    const doKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
        // 输入框里的按键不能漏给画布快捷键(Delete / 方向键等)。
        event.stopPropagation();

        if (event.key === 'Enter') {
            doCommit();
        } else if (event.key === 'Escape') {
            setEditing(null);
        }
    }, [doCommit]);

    const doFocus = React.useCallback((event: React.FocusEvent<HTMLInputElement>) => {
        setEditing(String(percent));
        event.target.select();
    }, [percent]);

    return (
        <div className='zoom-bar'>
            <Tooltip mouseEnterDelay={1} title={texts.common.zoomOut}>
                <Button icon={<MinusOutlined />} onClick={control.zoomOut} size='small' type='text' />
            </Tooltip>

            <input
                className='zoom-bar-value'
                onBlur={doCommit}
                onChange={e => setEditing(e.target.value)}
                onFocus={doFocus}
                onKeyDown={doKeyDown}
                title={texts.common.zoomLevel}
                value={editing ?? `${percent}%`}
            />

            <Tooltip mouseEnterDelay={1} title={texts.common.zoomIn}>
                <Button icon={<PlusOutlined />} onClick={control.zoomIn} size='small' type='text' />
            </Tooltip>

            <Tooltip mouseEnterDelay={1} title={texts.common.zoomReset}>
                <Button icon={<AimOutlined />} onClick={control.reset} size='small' type='text' />
            </Tooltip>
        </div>
    );
});
