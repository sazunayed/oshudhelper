export default function Confidence({ level }) {
  return <span className={`conf ${level}`}>{level}</span>;
}
