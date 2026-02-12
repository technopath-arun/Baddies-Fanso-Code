import { Injectable } from '@nestjs/common';
import axios, { AxiosResponse } from 'axios';
import { COUNTRIES } from '../constants';

@Injectable()
export class CountryService {
  constructor() { }

  private countryList;

  public getList() {
    if (this.countryList) {
      return this.countryList;
    }

    this.countryList = COUNTRIES.map((c) => ({
      name: c.name,
      code: c.code,
      flag: c.flag
    }));
    return this.countryList;
  }

  public async findCountryByIP(ip: string): Promise<AxiosResponse<any>> {
    try {
      const response = await axios.get(`http://ip-api.com/json/${ip}`);
      return response.data;
    } catch (e) {
      // const error = e.then(resp => resp);;
      return null;
    }
  }

  public async getCountryByHeaders(req: any, query: any) {
    let ipAddress = (query?.fromServerRequest ? req.headers['x-client-ip'] : req.headers['cf-connecting-ip']) || req.headers['x-forwarded-for'];
    const language = (req.headers['accept-language'] && req.headers['accept-language'].split(',')[1]) || (req.headers['accept-language'] && req.headers['accept-language'].split(',')[0]);

    if (!ipAddress || ['::1', '127.0.0.1'].includes(ipAddress)) {
      return {
        ipAddress: '',
        countryCode: '',
        language
      };
    }
    // eslint-disable-next-line prefer-destructuring
    ipAddress = ipAddress.split(',')[0];
    // to check 6
    if (ipAddress.substr(0, 7) === '::ffff:') {
      ipAddress = ipAddress.substr(7);
    }
    let countryCode = query?.fromServerRequest ? null : req.headers['cf-ipcountry'];
    if (!countryCode) {
      const userCountry = await this.findCountryByIP(ipAddress) as any;
      if (userCountry && userCountry?.status === 'success' && userCountry?.countryCode) {
        countryCode = userCountry.countryCode;
      }
    }

    return {
      ipAddress,
      countryCode,
      language
    };
  }
}
