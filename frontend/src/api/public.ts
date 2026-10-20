import type { Draft, ParentInfo } from "../admission/data";
import type { DonationRecord, SadqaRequest } from "../forms/store";
import { api, dataUrlToBlob } from "./client";

/** The three website forms → backend. Nothing is kept in the browser afterwards. */

export type ApplicationReceipt = {
  appNo: string;
  status: string;
  studentName: string;
  program: string;
  submittedAt: string;
  remarks: string | null;
};

const parent = (p: ParentInfo) => ({
  fullName: p.fullName.trim(),
  occupation: p.occupation || null,
  qualification: p.qualification || null,
  annualIncome: p.income ? Number(p.income) : null,
  mobile: p.mobile || "",
  aadhaar: p.aadhaar || "",
  pan: (p.pan || "").toUpperCase(),
});

/** multipart/form-data: `data` (JSON part), `photo`, and one `doc:<label>` file per document. */
export async function submitApplicationRemote(d: Draft): Promise<ApplicationReceipt> {
  const data = {
    student: {
      fullName: d.student.fullName.trim(),
      dob: d.student.dob,
      gender: d.student.gender,
      contact: d.student.contact,
      email: d.student.email || null,
    },
    address: { ...d.address },
    father: parent(d.father),
    mother: parent(d.mother),
    education: {
      prevMadrasa: d.education.prevMadrasa || null,
      yearLast: d.education.yearLast || null,
      course: d.education.course || null,
      certificates: d.education.certificates,
      modern: d.education.modern,
      schoolName: d.education.schoolName || null,
      medium: d.education.medium || null,
      standard: d.education.standard || null,
      tc: d.education.tc || null,
    },
    program: d.program,
    studentAccepted: d.declarations.student,
    parentAccepted: d.declarations.parent,
  };

  const fd = new FormData();
  fd.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
  fd.append("photo", dataUrlToBlob(d.student.photo), "photo.jpg");
  Object.entries(d.documents).forEach(([label, f]) => {
    if (f.data) fd.append(`doc:${label}`, dataUrlToBlob(f.data), f.name || label);
  });
  return api<ApplicationReceipt>("POST", "/api/public/applications", undefined, { form: fd, auth: false });
}

export function pledgeRemote(r: DonationRecord) {
  return api<{ referenceNo: string; createdAt: string }>(
    "POST",
    "/api/public/donations",
    {
      purpose: r.purpose,
      purposeUrdu: r.purposeUrdu || null,
      amount: r.amount,
      name: r.name,
      mobile: r.mobile,
      email: r.email || null,
      city: r.city,
      mode: r.mode,
      anonymous: r.anonymous,
      esaal: r.esaal || null,
      note: r.note || null,
    },
    { auth: false }
  );
}

export function requestBoxRemote(r: SadqaRequest) {
  return api<{ requestNo: string; createdAt: string }>(
    "POST",
    "/api/public/sadqa-requests",
    {
      name: r.name,
      mobile: r.mobile,
      email: r.email || null,
      locationType: r.locationType,
      placeName: r.placeName || null,
      address: r.address,
      area: r.area || null,
      city: r.city,
      pin: r.pin,
      boxes: r.boxes,
      frequency: r.frequency || null,
      contactTime: r.contactTime || null,
      note: r.note || null,
      agreed: true,
    },
    { auth: false }
  );
}


export function requestDawatRemote(r: {
  name: string;
  mobile: string;
  address: string;
  purpose: string;
  students: number | null;
  amount: number | null;
  reason: string;
  takenDate: string;
  takenTime: string;
  nextDate: string;
  nextTime: string;
  notes: string;
  website: string;
}) {
  return api<{ requestNo: string; createdAt: string }>(
    "POST",
    "/api/public/dawat-requests",
    {
      name: r.name,
      mobile: r.mobile,
      address: r.address || null,
      purpose: r.purpose,
      studentCount: r.students,
      amount: r.amount,
      reason: r.reason || null,
      takenDate: r.takenDate || null,
      takenTime: r.takenDate && r.takenTime ? r.takenTime : null,
      nextDate: r.nextDate || null,
      nextTime: r.nextDate && r.nextTime ? r.nextTime : null,
      notes: r.notes || null,
      website: r.website || null,
    },
    { auth: false }
  );
}

/** Pictures the admin added for the Gallery page (saved on Cloudinary). */
export type GalleryPic = { id: number; title: string; category: string; url: string };
export const fetchGallery = (): Promise<GalleryPic[]> => api<GalleryPic[]>("GET", "/api/public/gallery");
