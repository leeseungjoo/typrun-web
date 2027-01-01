/** 결과 판의 작은 수치 칸 — <dl className="tr-tiles"> 안에 놓는다 */
export default function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
