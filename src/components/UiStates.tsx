import { ReactNode } from 'react';
export function LoadingState({ label = 'Đang tải...' }: { label?: string }) { return <div className="ui-state" role="status"><span className="spinner" />{label}</div>; }
export function ErrorState({ title = 'Đã có lỗi xảy ra', action }: { title?: string; action?: ReactNode }) { return <div className="ui-state ui-state--error"><strong>{title}</strong>{action}</div>; }
export function EmptyState({ title, detail }: { title: string; detail?: string }) { return <div className="ui-state"><strong>{title}</strong>{detail && <span>{detail}</span>}</div>; }
