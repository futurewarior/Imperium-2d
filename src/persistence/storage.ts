// Port für Micro-Task 6. Erst die Persistenzschicht darf gespeicherte Daten validieren.
export interface StoragePort {
  read(): string | null
  write(serialized: string): void
}
