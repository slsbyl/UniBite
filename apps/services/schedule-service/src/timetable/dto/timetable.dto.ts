import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateNested } from 'class-validator';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export class LectureDto {
  @IsString() courseName: string;
  @IsInt() @Min(0) @Max(6) day: number;
  @Matches(TIME) start: string;
  @Matches(TIME) end: string;
  @IsOptional() @IsString() building?: string;
}
export class SaveTimetableDto {
  @IsArray() @ArrayMaxSize(60) @ValidateNested({ each: true }) @Type(() => LectureDto) lectures: LectureDto[];
  @IsOptional() @IsInt() @Min(0) @Max(30) walkMinutes?: number;
}
