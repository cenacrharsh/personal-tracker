import { api } from "./api"
import type {
  BillsData,
  Book,
  BooksData,
  CreditCardConfig,
  CreditCardsData,
  InsuranceDetails,
  PortfolioData,
  Snapshot,
  TrackersData,
  TravelData,
  VisitedCity,
  VitalsReport,
} from "./types"

// Only the fields that changed; insurance can change one sub-field at a time.
export type PortfolioPatch = Partial<Omit<PortfolioData, "lifeInsurance" | "healthInsurance">> & {
  lifeInsurance?: Partial<InsuranceDetails>
  healthInsurance?: Partial<InsuranceDetails>
}

export type BillKind = "card" | "insurance"

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
})

// Every write changes exactly one item on the server, never a whole collection.
export const repository = {
  getPortfolio: () => api<PortfolioData>("/portfolio"),
  updatePortfolio: (patch: PortfolioPatch) => api<void>("/portfolio", json("PATCH", patch)),

  getCreditCards: () => api<CreditCardsData>("/cards"),
  createCard: (card: CreditCardConfig) => api<void>("/cards", json("POST", card)),
  updateCard: (id: string, patch: Partial<Omit<CreditCardConfig, "id">>) =>
    api<void>(`/cards/${encodeURIComponent(id)}`, json("PATCH", patch)),
  deleteCard: (id: string) => api<void>(`/cards/${encodeURIComponent(id)}`, json("DELETE")),
  setCardMonthValue: (
    id: string,
    cell: { year: number; month: number; field: "cashback" | "expenses"; value: number },
  ) => api<void>(`/cards/${encodeURIComponent(id)}/months`, json("PUT", cell)),

  listSnapshots: () => api<Snapshot[]>("/snapshots"),
  upsertSnapshot: (snapshot: Snapshot) => api<void>("/snapshots", json("POST", snapshot)),

  getBills: () => api<BillsData>("/bills"),
  markBillPaid: (kind: BillKind, key: string, paidAt: number) =>
    api<void>(`/bills/${kind}/${encodeURIComponent(key)}`, json("PUT", { paidAt })),
  markBillUnpaid: (kind: BillKind, key: string) =>
    api<void>(`/bills/${kind}/${encodeURIComponent(key)}`, json("DELETE")),

  getTrackers: () => api<TrackersData>("/trackers"),
  markTrackerDay: (key: string, date: string) =>
    api<void>(`/trackers/${encodeURIComponent(key)}/${date}`, json("PUT")),
  unmarkTrackerDay: (key: string, date: string) =>
    api<void>(`/trackers/${encodeURIComponent(key)}/${date}`, json("DELETE")),

  listVitals: () => api<VitalsReport[]>("/vitals"),
  upsertVitalsReport: (report: VitalsReport) =>
    api<void>(`/vitals/${report.date}`, json("PUT", { lab: report.lab, notes: report.notes, results: report.results })),
  deleteVitalsReport: (date: string) => api<void>(`/vitals/${date}`, json("DELETE")),

  getTravel: () => api<TravelData>("/travel"),
  markTravelState: (code: string) => api<void>(`/travel/states/${code}`, json("PUT")),
  // Also removes the state's cities on the server.
  unmarkTravelState: (code: string) => api<void>(`/travel/states/${code}`, json("DELETE")),
  saveTravelCity: (city: VisitedCity) =>
    api<void>(
      `/travel/cities/${encodeURIComponent(city.id)}`,
      json("PUT", { name: city.name, stateCode: city.stateCode, lat: city.lat, lng: city.lng }),
    ),
  deleteTravelCity: (id: string) => api<void>(`/travel/cities/${encodeURIComponent(id)}`, json("DELETE")),

  getBooks: () => api<BooksData>("/books"),
  saveBook: ({ id, ...fields }: Book) => api<void>(`/books/${encodeURIComponent(id)}`, json("PUT", fields)),
  deleteBook: (id: string) => api<void>(`/books/${encodeURIComponent(id)}`, json("DELETE")),
  // Adds only the books not already saved; returns how many that was.
  importBooks: (books: Book[]) => api<{ added: number }>("/books/import", json("POST", { books })),
  setReadingGoal: (goal: number) => api<void>("/books/goal", json("PUT", { goal })),

  reset: () => api<void>("/data/reset", json("POST")),
}
