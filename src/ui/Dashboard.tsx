import { Card, Col, Row, Statistic, List, Typography } from "antd";
import { Link } from "react-router-dom";
import { listAudits, listMaterials, listWorks, publicWorks } from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime } from "../domain/text";
import { LoadError, Loading } from "./Guard";
import { StatusTag } from "./widgets";

export function Dashboard() {
  const works = useDb(listWorks);
  const materials = useDb(listMaterials);
  const audits = useDb(listAudits);
  if (works.loading || materials.loading) return <Loading />;
  if (works.error || !works.data) return <LoadError text={works.error} onRetry={works.reload} />;
  const pending = works.data.filter((item) => item.reviewStatus === "待审").length;
  const visible = publicWorks(works.data).length;
  const ready = (materials.data || []).filter((item) => item.processStatus === "就绪").length;
  return (
    <div>
      <Typography.Title level={3} style={{ marginTop: 0 }}>工作台</Typography.Title>
      <Row gutter={12}>
        <Col xs={12} md={6}><Card><Statistic title="待审" value={pending} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="目录可见" value={visible} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="就绪素材" value={ready} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="审计记录" value={(audits.data || []).length} /></Card></Col>
      </Row>
      <Card title="最近稿件" style={{ marginTop: 16 }} extra={<Link to="/admin/articles">文章管理</Link>}>
        <List
          dataSource={works.data.slice(0, 6)}
          locale={{ emptyText: "还没有稿件" }}
          renderItem={(item) => (
            <List.Item>
              <List.Item.Meta title={item.draft.title || "未命名"} description={`${item.code} · ${formatTime(item.updatedAt)}`} />
              <StatusTag value={item.reviewStatus} />
              <StatusTag value={item.publishStatus} />
            </List.Item>
          )}
        />
      </Card>
    </div>
  );
}
