// models/toJSON.js - one toJSON transform shared by every schema:
// "_id" becomes "id" (a string) and "__v" is never sent to the client.
export const toJSONOptions = {
  virtuals: true, // the "id" virtual: _id as a string
  versionKey: false, // no __v
  transform: (doc, ret) => {
    delete ret._id;
    return ret;
  },
};
