// models/toJSON.js - one toJSON transform shared by every schema:
// "_id" becomes "id" (a string), "__v" is never sent, and a password hash
// can never reach a response, even if a query selected it by mistake.
export const toJSONOptions = {
  virtuals: true, // the "id" virtual: _id as a string
  versionKey: false, // no __v
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.passwordHash;
    return ret;
  },
};
