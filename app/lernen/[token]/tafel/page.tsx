import { notFound } from "next/navigation";
import { WaitForBoard } from "@/components/whiteboard/WaitForBoard";
import { WhiteboardLoader } from "@/components/whiteboard/WhiteboardLoader";
import { getAssignment, getStudentByToken } from "@/lib/repo";
import { runningUnitForStudent } from "@/lib/units";
import { uebungAufsWhiteboard } from "@/lib/tafel-senden";
import { ensureBoardForUnit } from "@/lib/whiteboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Whiteboard", appleWebApp: { capable: true, title: "Whiteboard" } };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover" };

/** The student's tablet view: the board of the running unit, or a wait screen until the teacher starts one. */
export default async function StudentBoardPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ aufgabe?: string }> }) {
  const { token } = await params;
  const { aufgabe } = await searchParams;
  const student = getStudentByToken(token);
  if (!student) notFound();
  const unit = runningUnitForStudent(student.id);
  if (!unit) return <WaitForBoard name={student.name.split(" ")[0]} backHref={`/lernen/${token}`} />;
  ensureBoardForUnit(unit.id);
  // aus einer Übung („Ich rechne am Whiteboard“): ihre Aufgaben kommen mit aufs Whiteboard, was schon dort steht, nicht noch einmal
  const a = Number(aufgabe) > 0 ? getAssignment(Number(aufgabe)) : null;
  if (a && a.student_id === student.id && a.unit_id === unit.id) uebungAufsWhiteboard(unit.id, a.id);
  return <WhiteboardLoader role="schueler" endpoint={`/lernen/${token}/tafel`} query={`?einheit=${unit.id}`} studentName={student.name} backHref={`/lernen/${token}`} />;
}
