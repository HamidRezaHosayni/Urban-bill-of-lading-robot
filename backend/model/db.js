import mongoose from 'mongoose';

export const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/shipping_app';
    await mongoose.connect(mongoURI);
    console.log('connect database successfull .');
  } catch (error) {
    console.error('Error for Connect Database.', error.message);
    process.exit(1);
  }
};