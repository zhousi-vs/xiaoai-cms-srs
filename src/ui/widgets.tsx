import { Tag } from "antd";
import type { Result } from "../domain/api";

export function StatusTag({ value }: { value: string }) {
  if (!value) return <span>—</span>;
  let color = "default";
  if (/已公开|已通过|就绪|已入池|已发布|已激活|已认证|启用|已核实|已开通|已核验|可用/.test(value)) color = "green";
  else if (/待审|处理中|待审批|待核|pending|需补正|未归属/.test(value)) color = "gold";
  else if (/退回|失败|撤下|撤回|停用|拒绝|驳回|暂停|已关闭|已撤销|不可用|已归档|已合并/.test(value)) color = "red";
  return <Tag color={color}>{value}</Tag>;
}

export function explain(result: Result<unknown>, success: string): { type: "success" | "error"; text: string } {
  return result.ok ? { type: "success", text: success } : { type: "error", text: result.message };
}
