export interface RawPageDto {
  name: string;
  path: string;
}

export interface RawDistilledLinkDto {
  path: string;
  title: string;
  exists: boolean;
}

export interface RawHandwrittenNoteDto {
  id: string;
  date: string;
  folder: string;
  notePath: string;
  title: string;
  pages: RawPageDto[];
  transcription: string;
  distilledLinks: RawDistilledLinkDto[];
}

export interface PendingInboxImageDto {
  path: string;
  name: string;
  mimeType: string;
  sizeBytes: number | null;
  pageCount?: number;
}

export interface RawViewDto {
  vaultName: string;
  archived: RawHandwrittenNoteDto[];
  pending: PendingInboxImageDto[];
}

export interface UploadInboxImageRequestDto {
  filename: string;
  dataBase64: string;
}

export interface UploadInboxImageResponseDto {
  item: PendingInboxImageDto;
}
