import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ timestamps: true })
export class Timetable {
  @Prop({ required: true, unique: true }) userId: string;
  /** day: 0 = Sunday ... 6 = Saturday */
  @Prop({ type: [{ courseName: String, day: Number, start: String, end: String, building: String }], default: [] })
  lectures: { courseName: string; day: number; start: string; end: string; building?: string }[];
  @Prop({ default: 5 }) walkMinutes: number;
}
export type TimetableDocument = HydratedDocument<Timetable>;
export const TimetableSchema = SchemaFactory.createForClass(Timetable);
