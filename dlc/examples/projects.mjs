// DLC 独立示例。按 UTC 创建日期从新到旧，同一天保持输入顺序，未知日期排末尾。
// 产品采用其他时区时，替换 dateKey 参数。
export function orderProjects(projects, dateKey = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(value)) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString().slice(0, 10) : null;
}) {
  return projects.map((project, index) => ({ project, index, day: dateKey(project.createdAt) }))
    .sort((a, b) => {
      if (a.day === b.day) return a.index - b.index;
      if (!a.day) return 1;
      if (!b.day) return -1;
      return b.day.localeCompare(a.day);
    }).map(({ project }, index) => ({ ...project, number: index + 1 }));
}
